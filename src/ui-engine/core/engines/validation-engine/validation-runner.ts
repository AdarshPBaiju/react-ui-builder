import type { CrossFieldRule, FieldNode, FormLayoutNode, FormSchema } from '../../schemas/form.schema';
import type { PermissionContext } from '../../schemas/expression.types';
import { evaluateCondition } from '../rule-engine/expression';
import { evaluatePermission } from '../rule-engine/permissions';
import { getByPath } from '../form-engine/path-utils';
import type { FormIssue } from './issue-store';
import { formatErrorMessage } from './message-catalog';

export interface FieldRuntimeMeta {
  field: FieldNode;
  fullPath: string;
  row?: Record<string, unknown>;
  visible: boolean;
  required: boolean;
}

export function flattenActiveFields(
  nodes: FormLayoutNode[],
  values: Record<string, unknown>,
  permissions?: PermissionContext,
  scopeWizardStepId?: string
): FieldRuntimeMeta[] {
  const result: FieldRuntimeMeta[] = [];

  const walk = (list: FormLayoutNode[], prefix = '', row?: Record<string, unknown>) => {
    for (const node of list) {
      if ('visibleWhen' in node && node.visibleWhen) {
        if (!evaluateCondition(node.visibleWhen, { values, row, permissions }, true)) {
          continue;
        }
      }
      if ('permissions' in node && node.permissions) {
        if (evaluatePermission(node.permissions, permissions) === 'hidden') {
          continue;
        }
      }

      switch (node.kind) {
        case 'field': {
          const fullPath = prefix ? `${prefix}.${node.name}` : node.name;
          const reqCond = node.requiredWhen
            ? evaluateCondition(node.requiredWhen, { values, row, permissions }, false)
            : false;
          result.push({
            field: node,
            fullPath,
            row,
            visible: true,
            required: Boolean(node.validation?.required || reqCond),
          });
          break;
        }
        case 'grid':
        case 'flex':
        case 'section':
          walk(node.children, prefix, row);
          break;
        case 'split':
          walk(node.primary, prefix, row);
          walk(node.secondary, prefix, row);
          break;
        case 'tabs':
          for (const tab of node.tabs) {
            if (evaluateCondition(tab.visibleWhen, { values, row, permissions }, true)) {
              walk(tab.children, prefix, row);
            }
          }
          break;
        case 'accordion':
          for (const panel of node.panels) {
            if (evaluateCondition(panel.visibleWhen, { values, row, permissions }, true)) {
              walk(panel.children, prefix, row);
            }
          }
          break;
        case 'wizard':
          for (const step of node.steps) {
            if (scopeWizardStepId && step.id !== scopeWizardStepId) continue;
            if (evaluateCondition(step.skipWhen, { values, row, permissions }, false)) continue;
            walk(step.children, prefix, row);
          }
          break;
        case 'repeater': {
          const rows = getByPath(values, node.name);
          if (Array.isArray(rows)) {
            rows.forEach((r, idx) => {
              const rowObj = (r ?? {}) as Record<string, unknown>;
              const rowKey = typeof rowObj._rowId === 'string' ? rowObj._rowId : String(idx);
              const rowPath = `${node.name}.${rowKey}`;
              for (const rf of node.fields) {
                const reqCond = rf.requiredWhen
                  ? evaluateCondition(rf.requiredWhen, { values, row: rowObj, permissions }, false)
                  : false;
                const vis = evaluateCondition(rf.visibleWhen, { values, row: rowObj, permissions }, true);
                if (vis) {
                  result.push({
                    field: rf,
                    fullPath: `${rowPath}.${rf.name}`,
                    row: rowObj,
                    visible: true,
                    required: Boolean(rf.validation?.required || reqCond),
                  });
                }
              }
              if (node.itemLayout) {
                walk(node.itemLayout, rowPath, rowObj);
              }
            });
          }
          break;
        }
      }
    }
  };

  walk(nodes);
  return result;
}

function isEmpty(v: unknown): boolean {
  if (v === undefined || v === null || v === '') return true;
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

export function validateSingleField(meta: FieldRuntimeMeta, values: Record<string, unknown>): FormIssue[] {
  const { field, fullPath, row, required } = meta;
  const val = row ? getByPath(row, field.name) : getByPath(values, fullPath);
  const rules = field.validation;
  const out: FormIssue[] = [];
  let seq = 0;

  const pushIssue = (code: string, message: string, severity: 'error' | 'warning' = 'error') => {
    out.push({
      id: `fe_${fullPath}_${++seq}`,
      path: fullPath,
      source: 'fe-sync',
      severity,
      code,
      message,
    });
  };

  if (required && isEmpty(val)) {
    pushIssue(
      'REQUIRED',
      rules?.requiredMessage || formatErrorMessage('REQUIRED', { label: field.label })
    );
    return out;
  }

  if (field.type === 'multi-select' && (field.selectConfig?.minSelections !== undefined || field.selectConfig?.maxSelections !== undefined)) {
    const count = Array.isArray(val) ? val.length : 0;
    const minimum = Math.max(0, field.selectConfig.minSelections ?? 0);
    const maximum = field.selectConfig.maxSelections;
    if (count < minimum) pushIssue('MIN_SELECTIONS', `${field.label} requires at least ${minimum} selection${minimum === 1 ? '' : 's'}.`);
    if (maximum !== undefined && maximum >= 0 && count > maximum) pushIssue('MAX_SELECTIONS', `${field.label} allows at most ${maximum} selection${maximum === 1 ? '' : 's'}.`);
  }

  if (!isEmpty(val) && rules) {
    const numericValue = typeof val === 'number' ? val : typeof val === 'string' && val.trim() !== '' ? Number(val) : Number.NaN;
    const numericField = ['number', 'currency', 'slider', 'rating'].includes(field.type);
    if (numericField && rules.min !== undefined && Number.isFinite(numericValue) && numericValue < rules.min) {
      pushIssue('MIN_VALUE', formatErrorMessage('MIN_VALUE', { label: field.label, min: rules.min }));
    }
    if (numericField && rules.max !== undefined && Number.isFinite(numericValue) && numericValue > rules.max) {
      pushIssue('MAX_VALUE', formatErrorMessage('MAX_VALUE', { label: field.label, max: rules.max }));
    }
    if (rules.minLength !== undefined && String(val).length < rules.minLength) {
      pushIssue(
        'MIN_LENGTH',
        formatErrorMessage('MIN_LENGTH', { label: field.label, minLength: rules.minLength })
      );
    }
    if (rules.maxLength !== undefined && String(val).length > rules.maxLength) {
      pushIssue(
        'MAX_LENGTH',
        formatErrorMessage('MAX_LENGTH', { label: field.label, maxLength: rules.maxLength })
      );
    }
    if (rules.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val))) {
      pushIssue('INVALID_EMAIL', formatErrorMessage('INVALID_EMAIL'));
    }
    if (rules.url && !/^https?:\/\/.+/i.test(String(val))) {
      pushIssue('INVALID_URL', formatErrorMessage('INVALID_URL'));
    }
    if (rules.pattern) {
      try {
        if (!new RegExp(rules.pattern).test(String(val))) {
          pushIssue(
            'PATTERN_MISMATCH',
            rules.patternMessage || formatErrorMessage('PATTERN_MISMATCH', { label: field.label })
          );
        }
      } catch {
        pushIssue('INVALID_PATTERN_CONFIG', `Validation pattern for ${field.label} is invalid.`);
      }
    }
    if (rules.zod) {
      const zRes = rules.zod.safeParse(val);
      if (!zRes.success) {
        pushIssue('ZOD_ERROR', zRes.error.issues[0]?.message ?? 'Invalid value.');
      }
    }
    if (rules.custom) {
      const msg = rules.custom(val, values, row);
      if (msg) pushIssue('CUSTOM_RULE', msg);
    }
    if (rules.softWarning) {
      const warn = rules.softWarning(val, values);
      if (warn) pushIssue('SOFT_WARNING', warn, 'warning');
    }
  }

  return out;
}

export function runSyncValidation(
  schema: FormSchema,
  values: Record<string, unknown>,
  permissions?: PermissionContext,
  scopeWizardStepId?: string
): { syncIssues: FormIssue[]; crossIssues: FormIssue[] } {
  const fields = flattenActiveFields(schema.layout, values, permissions, scopeWizardStepId);
  const syncIssues: FormIssue[] = [];
  const crossIssues: FormIssue[] = [];

  for (const meta of fields) {
    syncIssues.push(...validateSingleField(meta, values));
  }

  if (!scopeWizardStepId && schema.zodSchema) {
    const zRes = schema.zodSchema.safeParse(values);
    if (!zRes.success) {
      zRes.error.issues.forEach((zIssue, idx) => {
        const path = zIssue.path.join('.') || '_form';
        crossIssues.push({
          id: `fe_zod_${idx}`,
          path,
          source: 'fe-cross',
          severity: 'error',
          code: 'ZOD_FORM_ERROR',
          message: zIssue.message,
        });
      });
    }
  }

  if (schema.crossFieldRules) {
    schema.crossFieldRules.forEach((rule: CrossFieldRule) => {
      if (!rule.validate(values)) {
        crossIssues.push({
          id: `fe_cross_${rule.id}`,
          path: rule.path,
          source: 'fe-cross',
          severity: rule.severity ?? 'error',
          code: rule.code,
          message: rule.message,
        });
      }
    });
  }

  return { syncIssues, crossIssues };
}

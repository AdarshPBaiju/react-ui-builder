import type { RuleContext } from '../../schemas/expression.types';
import type { CreatableConfig } from '../../schemas/form.schema';
import { evaluateCondition } from '../rule-engine/expression';
import { evaluatePermission } from '../rule-engine/permissions';

export interface CreatableEvaluation {
  visible: boolean;
  disabled: boolean;
  disabledReason?: string;
  label: string;
}

/**
 * Evaluates whether the inline "+ Create" footer appears based on trigger,
 * query length, RBAC permissions, and form state visibleWhen/disabledWhen rules.
 */
export function evaluateCreatableGate(
  config: CreatableConfig | undefined,
  ctx: RuleContext,
  state: { query: string; visibleOptionCount: number; totalOptionCount: number }
): CreatableEvaluation {
  if (!config || !config.enabled) {
    return { visible: false, disabled: false, label: '' };
  }

  if (config.permissions && evaluatePermission(config.permissions, ctx.permissions) !== 'editable') {
    return { visible: false, disabled: false, label: '' };
  }

  if (config.visibleWhen && !evaluateCondition(config.visibleWhen, ctx, true)) {
    return { visible: false, disabled: false, label: '' };
  }

  const q = state.query.trim();
  if (config.minQueryLength && q.length < config.minQueryLength) {
    return { visible: false, disabled: false, label: '' };
  }

  const noMatch = state.visibleOptionCount === 0;
  const emptyList = state.totalOptionCount === 0;

  let triggerMatched = false;
  switch (config.trigger) {
    case 'always':
      triggerMatched = true;
      break;
    case 'on-no-match':
      triggerMatched = noMatch;
      break;
    case 'on-empty-list':
      triggerMatched = emptyList;
      break;
    case 'on-empty-or-no-match':
      triggerMatched = emptyList || noMatch;
      break;
  }

  if (!triggerMatched) {
    return { visible: false, disabled: false, label: '' };
  }

  const disabled = config.disabledWhen ? evaluateCondition(config.disabledWhen, ctx, false) : false;
  const template = config.labelTemplate ?? (q ? `+ Create "{{query}}"` : '+ Create New');
  const label = template.replace(/\{\{query\}\}/g, q);

  return {
    visible: true,
    disabled,
    disabledReason: disabled ? config.disabledReason : undefined,
    label,
  };
}

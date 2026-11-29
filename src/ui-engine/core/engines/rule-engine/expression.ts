import type {
  ComputeRule,
  ConditionRule,
  FieldCondition,
  RuleContext,
} from '../../schemas/expression.types';
import { getByPath } from '../form-engine/path-utils';

/**
 * Resolves a field path supporting `$row.<field>` and `$root.<field>` prefixes.
 */
export function resolveScopedPath(
  path: string,
  values: Record<string, unknown>,
  row?: Record<string, unknown>
): unknown {
  if (path.startsWith('$row.')) {
    return row ? getByPath(row, path.slice(5)) : undefined;
  }
  if (path.startsWith('$root.')) {
    return getByPath(values, path.slice(6));
  }
  if (row && Object.prototype.hasOwnProperty.call(row, path)) {
    return getByPath(row, path);
  }
  return getByPath(values, path);
}

function isEmptyVal(val: unknown): boolean {
  if (val === null || val === undefined || val === '') return true;
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function evalFieldCondition(cond: FieldCondition, ctx: RuleContext): boolean {
  const actual = resolveScopedPath(cond.field, ctx.values, ctx.row);
  const expected = cond.value;

  switch (cond.op) {
    case 'eq':
      return actual === expected;
    case 'neq':
      return actual !== expected;
    case 'gt':
      return Number(actual) > Number(expected);
    case 'gte':
      return Number(actual) >= Number(expected);
    case 'lt':
      return Number(actual) < Number(expected);
    case 'lte':
      return Number(actual) <= Number(expected);
    case 'in':
      return Array.isArray(expected) && expected.includes(actual);
    case 'notIn':
      return Array.isArray(expected) && !expected.includes(actual);
    case 'contains':
      if (Array.isArray(actual)) return actual.includes(expected);
      return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'startsWith':
      return String(actual ?? '').startsWith(String(expected ?? ''));
    case 'endsWith':
      return String(actual ?? '').endsWith(String(expected ?? ''));
    case 'empty':
      return isEmptyVal(actual);
    case 'notEmpty':
      return !isEmptyVal(actual);
    case 'regex': {
      try {
        return new RegExp(String(expected)).test(String(actual ?? ''));
      } catch {
        return false;
      }
    }
    default:
      return false;
  }
}

/**
 * Zero-eval pure AST condition evaluator. Supports TypeScript callbacks locally
 * and JSON-serializable condition trees safely across FE/BE/Studio.
 */
export function evaluateCondition(rule: ConditionRule | undefined, ctx: RuleContext, defaultValue = true): boolean {
  if (!rule) return defaultValue;
  if (typeof rule === 'function') return Boolean(rule(ctx));
  if ('and' in rule) return rule.and.every((child) => evaluateCondition(child, ctx, true));
  if ('or' in rule) return rule.or.some((child) => evaluateCondition(child, ctx, false));
  if ('not' in rule) return !evaluateCondition(rule.not, ctx, true);
  return evalFieldCondition(rule, ctx);
}

/**
 * Evaluates a single ComputeRule (declarative or callback) cleanly with zero eval.
 */
export function evaluateComputeRule(rule: ComputeRule, ctx: RuleContext): unknown {
  if ('fn' in rule) {
    return rule.fn(ctx);
  }

  const args = rule.args ?? [];
  const resolveArg = (argPath: string): unknown => {
    // Aggregate across array rows: "$rows.items.lineTotal"
    if (argPath.startsWith('$rows.')) {
      const rest = argPath.slice(6);
      const firstDot = rest.indexOf('.');
      if (firstDot === -1) return [];
      const arrPath = rest.slice(0, firstDot);
      const itemField = rest.slice(firstDot + 1);
      const rows = getByPath(ctx.values, arrPath);
      if (!Array.isArray(rows)) return [];
      return rows.map((r) => (r && typeof r === 'object' ? getByPath(r, itemField) : undefined));
    }
    return resolveScopedPath(argPath, ctx.values, ctx.row);
  };

  const toNumList = (): number[] => {
    const out: number[] = [];
    for (const arg of args) {
      const val = resolveArg(arg);
      if (Array.isArray(val)) {
        for (const v of val) {
          const n = Number(v);
          if (Number.isFinite(n)) out.push(n);
        }
      } else {
        const n = Number(val);
        if (Number.isFinite(n)) out.push(n);
      }
    }
    return out;
  };

  const round = (n: number) =>
    rule.precision !== undefined ? Number(n.toFixed(rule.precision)) : n;

  switch (rule.op) {
    case 'sum':
      return round(toNumList().reduce((acc, n) => acc + n, 0));
    case 'multiply': {
      const nums = toNumList();
      if (nums.length === 0) return 0;
      return round(nums.reduce((acc, n) => acc * n, 1));
    }
    case 'subtract': {
      const nums = toNumList();
      if (nums.length === 0) return 0;
      return round(nums.slice(1).reduce((acc, n) => acc - n, nums[0]));
    }
    case 'divide': {
      const nums = toNumList();
      if (nums.length < 2 || nums[1] === 0) return 0;
      return round(nums[0] / nums[1]);
    }
    case 'concat':
      return args.map((a) => String(resolveArg(a) ?? '')).join('');
    case 'template':
      return (rule.template ?? '').replace(/\{\{([^}]+)\}\}/g, (_, key: string) =>
        String(resolveScopedPath(key.trim(), ctx.values, ctx.row) ?? '')
      );
    case 'count': {
      if (args.length === 0) return 0;
      const val = resolveScopedPath(args[0], ctx.values, ctx.row);
      return Array.isArray(val) ? val.length : 0;
    }
    case 'coalesce': {
      for (const a of args) {
        const v = resolveArg(a);
        if (!isEmptyVal(v)) return v;
      }
      return null;
    }
    default:
      return undefined;
  }
}

/**
 * Pure JSON-serializable condition and computation expression AST types,
 * plus optional TypeScript callback escape hatches for local TS schemas.
 */

export type ComparisonOp =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'in'
  | 'notIn'
  | 'contains'
  | 'startsWith'
  | 'endsWith'
  | 'empty'
  | 'notEmpty'
  | 'regex';

export interface FieldCondition {
  field: string;
  op: ComparisonOp;
  value?: unknown;
}

export interface AndCondition {
  and: ConditionRule[];
}

export interface OrCondition {
  or: ConditionRule[];
}

export interface NotCondition {
  not: ConditionRule;
}

export interface PermissionContext {
  roles: string[];
  scopes: string[];
  tenantPlan?: string;
  recordStatus?: string;
  userId?: string;
  userEmail?: string;
}

export interface RuleContext {
  values: Record<string, unknown>;
  row?: Record<string, unknown>;
  rowIndex?: number;
  permissions?: PermissionContext;
  mode?: 'edit' | 'detail' | 'inline-edit' | 'readOnly-audit';
}

export type ConditionCallback = (ctx: RuleContext) => boolean;

export type ConditionRule =
  | FieldCondition
  | AndCondition
  | OrCondition
  | NotCondition
  | ConditionCallback;

export type ComputeOp = 'sum' | 'multiply' | 'subtract' | 'divide' | 'concat' | 'template' | 'count' | 'coalesce';

export interface DeclarativeComputeRule {
  op: ComputeOp;
  /** Paths relative to form root or $row (e.g. "$row.qty", "$rows.items.lineTotal", "discount") */
  args?: string[];
  /** Template string with {{path}} tokens when op === 'template' */
  template?: string;
  /** Explicit dependencies for topological sort */
  deps?: string[];
  precision?: number;
}

export interface CallbackComputeRule {
  deps: string[];
  fn: (ctx: RuleContext) => unknown;
}

export type ComputeRule = DeclarativeComputeRule | CallbackComputeRule;

export interface PermissionRule {
  roles?: string[];
  scopes?: string[];
  requireAllScopes?: boolean;
  denyWhenStatus?: string[];
  /** When true, unauthorized fields show masked text (e.g. •••• 8492) instead of hidden */
  maskIfUnauthorized?: boolean;
  maskPattern?: string;
  revealScope?: string;
}

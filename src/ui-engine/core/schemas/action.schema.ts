import type { ConditionRule, PermissionRule } from './expression.types';

export type ActionType =
  | 'open-drawer'
  | 'open-modal'
  | 'api-mutation'
  | 'confirm-then-run'
  | 'download'
  | 'navigate'
  | 'print'
  | 'callback';

export interface ActionSchema {
  id: string;
  label: string;
  icon?: string;
  type: ActionType;
  intent?: 'primary' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  variant?: 'solid' | 'soft' | 'outline' | 'ghost';
  priority?: 1 | 2 | 3;
  shortcut?: string;
  formSchemaId?: string;
  endpoint?: string;
  method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  confirmTitle?: string;
  confirmMessage?: string;
  confirmTypedPhrase?: string;
  navigateTo?: string;
  invalidates?: string[];
  visibleWhen?: ConditionRule;
  disabledWhen?: ConditionRule;
  disabledReason?: string;
  permissions?: PermissionRule;
  onExecute?: (ctx: Record<string, unknown>) => Promise<void> | void;
}

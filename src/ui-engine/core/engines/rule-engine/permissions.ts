import type { PermissionContext, PermissionRule } from '../../schemas/expression.types';
import { applyIdMask, type MaskingConfig } from './masking-engine';

export type FieldAccessState = 'editable' | 'readOnly' | 'masked' | 'hidden';

export function evaluatePermission(
  rule: PermissionRule | undefined,
  ctx: PermissionContext | undefined
): FieldAccessState {
  if (!rule) return 'editable';

  // Workflow record status locks (e.g. locked approved financial records)
  if (rule.denyWhenStatus && ctx?.recordStatus && rule.denyWhenStatus.includes(ctx.recordStatus)) {
    return 'readOnly';
  }

  const roles = ctx?.roles ?? [];
  const scopes = ctx?.scopes ?? [];

  let roleOk = true;
  if (rule.roles && rule.roles.length > 0) {
    roleOk = rule.roles.some((r) => roles.includes(r));
  }

  let scopeOk = true;
  if (rule.scopes && rule.scopes.length > 0) {
    scopeOk = rule.requireAllScopes
      ? rule.scopes.every((s) => scopes.includes(s))
      : rule.scopes.some((s) => scopes.includes(s));
  }

  if (roleOk && scopeOk) return 'editable';
  return rule.maskIfUnauthorized ? 'masked' : 'hidden';
}

export function canRevealMaskedValue(
  rule: PermissionRule | undefined,
  maskCfg: MaskingConfig | undefined,
  ctx: PermissionContext | undefined
): boolean {
  const scopes = ctx?.scopes ?? [];
  if (maskCfg?.revealScopes?.length) {
    return maskCfg.revealScopes.some((s) => scopes.includes(s));
  }
  if (rule?.revealScope) {
    return scopes.includes(rule.revealScope);
  }
  return Boolean(maskCfg?.allowReveal);
}

export function maskValue(value: unknown, patternOrConfig: string | MaskingConfig = '••••'): string {
  if (typeof patternOrConfig === 'string') {
    const str = String(value ?? '');
    if (!str) return patternOrConfig;
    if (str.length <= 4) return patternOrConfig;
    return `${patternOrConfig} ${str.slice(-4)}`;
  }
  return applyIdMask(value, patternOrConfig).masked;
}

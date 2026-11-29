import type { FieldNode } from '../../schemas/form.schema';
import type { FormIssue } from './issue-store';

export interface NormalizedApiErrorInput {
  kind:
    | 'network'
    | 'timeout'
    | 'aborted'
    | 'auth'
    | 'forbidden'
    | 'validation'
    | 'conflict'
    | 'rate-limit'
    | 'server'
    | 'unknown';
  status?: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
  nonFieldErrors?: string[];
  traceId?: string;
}

export interface HydrateServerErrorsOptions {
  /** All known schema fields for alias resolution & orphan detection */
  fields: Array<Pick<FieldNode, 'name' | 'backendKey' | 'label' | 'clearBeErrorOnDeps'>>;
  /** Map of arrayPath -> ordered _rowId snapshot captured at submit time */
  rowIdSnapshot?: Record<string, string[]>;
  /** Visible/mounted paths so hidden/RBAC/unknown paths promote cleanly to form banner */
  mountedPaths?: Set<string>;
  promoteOrphans?: boolean;
}

function snakeToCamel(input: string): string {
  return input.replace(/_([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());
}

function normalizeArraySegments(rawPath: string): string {
  return rawPath.replace(/\[(\d+)\]/g, '.$1');
}

function translateToCanonicalPath(
  rawPath: string,
  options: HydrateServerErrorsOptions
): { canonicalPath: string; matchedField?: Pick<FieldNode, 'name' | 'backendKey' | 'label' | 'clearBeErrorOnDeps'> } {
  const dotted = normalizeArraySegments(rawPath);
  const segs = dotted.split('.').filter(Boolean);

  // Translate positional indices (e.g. items.1.tax_rate) into stable _rowId paths (items.r_abc.taxRate)
  const translatedSegs: string[] = [];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (/^\d+$/.test(seg) && i > 0) {
      const arrayKey = segs.slice(0, i).join('.');
      const rowIds = options.rowIdSnapshot?.[arrayKey];
      const idx = Number(seg);
      if (rowIds && rowIds[idx]) {
        translatedSegs.push(rowIds[idx]);
        continue;
      }
    }
    translatedSegs.push(seg);
  }

  const candidateRaw = translatedSegs.join('.');
  const candidateCamel = translatedSegs
    .map((s) => (s.startsWith('r_') || /^\d+$/.test(s) ? s : snakeToCamel(s)))
    .join('.');

  const matched = options.fields.find(
    (f) =>
      f.backendKey === rawPath ||
      f.backendKey === candidateRaw ||
      f.name === candidateRaw ||
      f.name === candidateCamel ||
      f.name === segs[segs.length - 1] ||
      f.name === snakeToCamel(segs[segs.length - 1] ?? '')
  );

  if (matched && translatedSegs.length === 1) {
    return { canonicalPath: matched.name, matchedField: matched };
  }

  return { canonicalPath: candidateCamel || candidateRaw, matchedField: matched };
}

/**
 * Translates normalized ApiError envelopes (DRF, RFC 7807, GraphQL, 5xx)
 * into multi-lane FormIssues with _rowId tracking & orphan safety net.
 */
export function hydrateServerErrors(
  apiError: NormalizedApiErrorInput,
  options: HydrateServerErrorsOptions
): FormIssue[] {
  const issues: FormIssue[] = [];
  let seq = 0;
  const nextId = () => `be_${++seq}`;

  if (apiError.kind === 'server' || apiError.kind === 'network' || apiError.kind === 'timeout') {
    issues.push({
      id: nextId(),
      path: '_form',
      source: 'system',
      severity: 'error',
      code: apiError.code || 'SERVER_SYSTEM_ERROR',
      message: apiError.message || 'Server error occurred. Please retry.',
      traceId: apiError.traceId,
    });
    return issues;
  }

  if (apiError.kind === 'conflict') {
    issues.push({
      id: nextId(),
      path: '_form',
      source: 'be-conflict',
      severity: 'error',
      code: 'VERSION_CONFLICT',
      message: apiError.message || 'This record was modified by someone else. Review conflicts before saving.',
      traceId: apiError.traceId,
    });
  }

  if (apiError.nonFieldErrors) {
    for (const msg of apiError.nonFieldErrors) {
      issues.push({
        id: nextId(),
        path: '_form',
        source: 'be-form',
        severity: 'error',
        code: apiError.code || 'SERVER_FORM_ERROR',
        message: msg,
        traceId: apiError.traceId,
      });
    }
  }

  if (apiError.fieldErrors) {
    for (const [rawPath, messages] of Object.entries(apiError.fieldErrors)) {
      const { canonicalPath, matchedField } = translateToCanonicalPath(rawPath, options);
      const isMounted = !options.mountedPaths || options.mountedPaths.has(canonicalPath);
      const promoteOrphan = options.promoteOrphans !== false && !isMounted;

      for (const msg of messages) {
        if (promoteOrphan) {
          const label = matchedField?.label ?? rawPath;
          issues.push({
            id: nextId(),
            path: '_form',
            source: 'be-form',
            severity: 'error',
            code: 'ORPHAN_SERVER_ERROR',
            message: `${label}: ${msg}`,
            rawPath,
            traceId: apiError.traceId,
          });
        } else {
          issues.push({
            id: nextId(),
            path: canonicalPath,
            source: 'be-field',
            severity: 'error',
            code: 'SERVER_FIELD_ERROR',
            message: msg,
            clearOnDepsChange: matchedField?.clearBeErrorOnDeps,
            rawPath,
            traceId: apiError.traceId,
          });
        }
      }
    }
  }

  if (issues.length === 0 && apiError.message) {
    issues.push({
      id: nextId(),
      path: '_form',
      source: 'be-form',
      severity: 'error',
      code: apiError.code || 'SERVER_ERROR',
      message: apiError.message,
      traceId: apiError.traceId,
    });
  }

  return issues;
}

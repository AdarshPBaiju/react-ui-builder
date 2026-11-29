import { getByPath, setByPath, stripInternalMetadata } from './path-utils';

export interface JsonPatchOp {
  op: 'replace' | 'add' | 'remove';
  path: string;
  value?: unknown;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, idx) => deepEqual(item, b[idx]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const keysA = Object.keys(a as Record<string, unknown>);
    const keysB = Object.keys(b as Record<string, unknown>);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) =>
      deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
    );
  }
  return false;
}

/**
 * Returns only the dirty leaf paths changed since baseline.
 */
export function getDirtyPaths(
  initial: Record<string, unknown>,
  current: Record<string, unknown>,
  prefix = ''
): string[] {
  const dirty: string[] = [];
  const keys = new Set([...Object.keys(initial), ...Object.keys(current)]);

  for (const key of keys) {
    if (key === '_rowId') continue;
    const path = prefix ? `${prefix}.${key}` : key;
    const prevVal = initial[key];
    const nextVal = current[key];

    if (deepEqual(prevVal, nextVal)) continue;

    if (
      prevVal &&
      nextVal &&
      typeof prevVal === 'object' &&
      typeof nextVal === 'object' &&
      !Array.isArray(prevVal) &&
      !Array.isArray(nextVal)
    ) {
      dirty.push(...getDirtyPaths(prevVal as Record<string, unknown>, nextVal as Record<string, unknown>, path));
    } else {
      dirty.push(path);
    }
  }

  return dirty;
}

/**
 * Returns a partial payload containing only modified fields for safe PATCH requests.
 */
export function getDirtyValues(
  initial: Record<string, unknown>,
  current: Record<string, unknown>
): Record<string, unknown> {
  const dirtyPaths = getDirtyPaths(initial, current);
  let out: Record<string, unknown> = {};
  for (const path of dirtyPaths) {
    out = setByPath(out, path, stripInternalMetadata(getByPath(current, path)));
  }
  return out;
}

/**
 * Generates RFC 6902 JSON Patch operations for modified leaf paths.
 */
export function buildJsonPatchOps(
  initial: Record<string, unknown>,
  current: Record<string, unknown>
): JsonPatchOp[] {
  const dirtyPaths = getDirtyPaths(initial, current);
  return dirtyPaths.map((path) => {
    const pointer = `/${path.replace(/\./g, '/')}`;
    const prev = getByPath(initial, path);
    const next = stripInternalMetadata(getByPath(current, path));
    if (next === undefined) return { op: 'remove', path: pointer };
    if (prev === undefined) return { op: 'add', path: pointer, value: next };
    return { op: 'replace', path: pointer, value: next };
  });
}

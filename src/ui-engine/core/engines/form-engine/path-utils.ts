/**
 * Immutable nested path utilities supporting dot & bracket syntax
 * plus stable _rowId UUID management for Repeaters and EditableGridForm.
 */

export const ROW_ID_KEY = '_rowId';

export function createRowId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `r_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `r_${Math.random().toString(36).slice(2, 10)}`;
}

export function parsePathSegments(path: string): string[] {
  if (!path) return [];
  return path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean);
}

export function getByPath(obj: unknown, path: string): unknown {
  if (!path) return obj;
  const segs = parsePathSegments(path);
  let cur: any = obj;
  for (const seg of segs) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[seg];
  }
  return cur;
}

export function setByPath<T extends Record<string, any>>(obj: T, path: string, value: unknown): T {
  const segs = parsePathSegments(path);
  if (segs.length === 0) return obj;

  const cloneContainer = (curr: unknown, nextSeg: string): any => {
    if (Array.isArray(curr)) return [...curr];
    if (curr && typeof curr === 'object') return { ...curr };
    return /^\d+$/.test(nextSeg) ? [] : {};
  };

  const root = cloneContainer(obj, segs[0]);
  let cursor = root;

  for (let i = 0; i < segs.length - 1; i++) {
    const seg = segs[i];
    const nextSeg = segs[i + 1];
    cursor[seg] = cloneContainer(cursor[seg], nextSeg);
    cursor = cursor[seg];
  }

  cursor[segs[segs.length - 1]] = value;
  return root as T;
}

export function deleteByPath<T extends Record<string, any>>(obj: T, path: string): T {
  const segs = parsePathSegments(path);
  if (segs.length === 0) return obj;
  const root: any = Array.isArray(obj) ? [...obj] : { ...obj };
  let cursor = root;
  for (let i = 0; i < segs.length - 1; i++) {
    const seg = segs[i];
    if (!cursor[seg] || typeof cursor[seg] !== 'object') return obj;
    cursor[seg] = Array.isArray(cursor[seg]) ? [...cursor[seg]] : { ...cursor[seg] };
    cursor = cursor[seg];
  }
  const last = segs[segs.length - 1];
  if (Array.isArray(cursor)) {
    cursor.splice(Number(last), 1);
  } else {
    delete cursor[last];
  }
  return root as T;
}

export function ensureRowIds<T extends Record<string, unknown>>(rows: T[]): Array<T & { _rowId: string }> {
  return rows.map((row) =>
    typeof row._rowId === 'string' && row._rowId.length > 0
      ? (row as T & { _rowId: string })
      : { ...row, [ROW_ID_KEY]: createRowId() }
  );
}

/**
 * Recursively strips internal _rowId keys before form submission or JSON export.
 */
export function stripInternalMetadata<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripInternalMetadata(item)) as unknown as T;
  }
  if (input && typeof input === 'object' && !(input instanceof File) && !(input instanceof Blob)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) {
      if (k === ROW_ID_KEY) continue;
      out[k] = stripInternalMetadata(v);
    }
    return out as T;
  }
  return input;
}

export function moveArrayItem<T>(arr: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= arr.length || toIndex >= arr.length) {
    return arr;
  }
  const next = [...arr];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

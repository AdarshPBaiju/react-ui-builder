import type { ApiError, BackendProtocolCodec } from '../../core/engines/api-engine/types';

function flattenDrfErrors(
  obj: unknown,
  prefix = '',
  fieldErrors: Record<string, string[]> = {},
  nonFieldErrors: string[] = []
) {
  if (typeof obj === 'string') {
    if (!prefix || prefix === 'non_field_errors' || prefix === 'detail') {
      nonFieldErrors.push(obj);
    } else {
      fieldErrors[prefix] = [...(fieldErrors[prefix] ?? []), obj];
    }
    return;
  }

  if (Array.isArray(obj)) {
    const allStrings = obj.every((x) => typeof x === 'string');
    if (allStrings) {
      if (!prefix || prefix === 'non_field_errors' || prefix === 'detail') {
        nonFieldErrors.push(...(obj as string[]));
      } else {
        fieldErrors[prefix] = [...(fieldErrors[prefix] ?? []), ...(obj as string[])];
      }
      return;
    }
    obj.forEach((item, idx) => {
      if (item && typeof item === 'object' && Object.keys(item as object).length > 0) {
        flattenDrfErrors(item, `${prefix}[${idx}]`, fieldErrors, nonFieldErrors);
      }
    });
    return;
  }

  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const nextPrefix = prefix ? `${prefix}.${k}` : k;
      flattenDrfErrors(v, nextPrefix, fieldErrors, nonFieldErrors);
    }
  }
}

export const drfCodec: BackendProtocolCodec = {
  name: 'drf',
  encodeQuery(query) {
    const out: Record<string, unknown> = { ...query };
    if (Array.isArray(out.sort) && out.sort.length > 0) {
      out.ordering = (out.sort as Array<{ id: string; desc: boolean }>)
        .map((s) => `${s.desc ? '-' : ''}${s.id}`)
        .join(',');
      delete out.sort;
    }
    if (Array.isArray(out.fields)) {
      out.fields = (out.fields as string[]).join(',');
    }
    return out;
  },
  decodeListResponse<T>(raw: unknown) {
    if (Array.isArray(raw)) return { items: raw as T[], total: raw.length, hasMore: false };
    const r = (raw ?? {}) as { count?: number; next?: string | null; results?: T[] };
    return {
      items: r.results ?? [],
      total: r.count,
      nextCursor: r.next ?? null,
      hasMore: Boolean(r.next),
    };
  },
  decodeError(_status, data): Partial<ApiError> {
    const fieldErrors: Record<string, string[]> = {};
    const nonFieldErrors: string[] = [];
    flattenDrfErrors(data, '', fieldErrors, nonFieldErrors);
    return {
      message: nonFieldErrors[0] ?? 'Validation failed.',
      fieldErrors: Object.keys(fieldErrors).length ? fieldErrors : undefined,
      nonFieldErrors: nonFieldErrors.length ? nonFieldErrors : undefined,
    };
  },
};

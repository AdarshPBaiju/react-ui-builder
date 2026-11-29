import type { ApiError, BackendProtocolCodec } from '../../core/engines/api-engine/types';

export const rfc7807Codec: BackendProtocolCodec = {
  name: 'rest-rfc7807',
  decodeListResponse<T>(raw: unknown) {
    if (Array.isArray(raw)) return { items: raw as T[], total: raw.length, hasMore: false };
    const r = (raw ?? {}) as { items?: T[]; data?: T[]; total?: number; nextCursor?: string | null };
    const items = r.items ?? r.data ?? [];
    return { items, total: r.total ?? items.length, nextCursor: r.nextCursor ?? null, hasMore: Boolean(r.nextCursor) };
  },
  decodeError(_status, data): Partial<ApiError> {
    const obj = (data ?? {}) as {
      title?: string;
      detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>;
      'invalid-params'?: Array<{ name: string; reason: string }>;
    };
    const fieldErrors: Record<string, string[]> = {};
    const nonFieldErrors: string[] = [];

    if (Array.isArray(obj['invalid-params'])) {
      for (const p of obj['invalid-params']) {
        fieldErrors[p.name] = [...(fieldErrors[p.name] ?? []), p.reason];
      }
    }

    // FastAPI / Pydantic style detail array: loc: ["body", "items", 1, "qty"]
    if (Array.isArray(obj.detail)) {
      for (const item of obj.detail) {
        const loc = (item.loc ?? []).filter((s) => s !== 'body' && s !== 'query');
        const path = loc
          .map((seg, i) => (typeof seg === 'number' && i > 0 ? `[${seg}]` : i > 0 ? `.${seg}` : String(seg)))
          .join('');
        if (path) {
          fieldErrors[path] = [...(fieldErrors[path] ?? []), item.msg ?? 'Invalid value'];
        } else if (item.msg) {
          nonFieldErrors.push(item.msg);
        }
      }
    } else if (typeof obj.detail === 'string') {
      nonFieldErrors.push(obj.detail);
    }

    return {
      message: obj.title || nonFieldErrors[0] || 'Request validation error',
      fieldErrors: Object.keys(fieldErrors).length ? fieldErrors : undefined,
      nonFieldErrors: nonFieldErrors.length ? nonFieldErrors : undefined,
    };
  },
};

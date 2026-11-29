import axios from 'axios';
import type { ApiError, BackendProtocolCodec } from './types';

function parseRetryAfterHeader(raw: unknown): number | undefined {
  if (!raw) return undefined;
  const num = Number(raw);
  if (Number.isFinite(num)) return num * 1000;
  const dateMs = Date.parse(String(raw));
  return Number.isFinite(dateMs) ? Math.max(0, dateMs - Date.now()) : undefined;
}

export function normalizeAxiosError(err: unknown, codec?: BackendProtocolCodec): ApiError {
  if (axios.isCancel(err) || (err as { name?: string })?.name === 'AbortError' || (err as { code?: string })?.code === 'ERR_CANCELED') {
    return {
      kind: 'aborted',
      code: 'REQUEST_ABORTED',
      message: 'Request was cancelled.',
      raw: err,
    };
  }

  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const headers = err.response?.headers as Record<string, unknown> | undefined;
    const traceId = (headers?.['x-request-id'] ?? err.config?.headers?.['X-Request-ID']) as string | undefined;

    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      return { kind: 'timeout', code: 'REQUEST_TIMEOUT', message: 'Request timed out.', traceId, raw: err };
    }
    if (!err.response) {
      return { kind: 'network', code: 'NETWORK_ERROR', message: err.message || 'Network unavailable.', traceId, raw: err };
    }

    const data = err.response.data;
    const codecParsed = codec?.decodeError(status, data) ?? {};

    if (status === 401) {
      return { kind: 'auth', status, code: 'UNAUTHORIZED', message: codecParsed.message || 'Session expired.', traceId, raw: err };
    }
    if (status === 403) {
      return { kind: 'forbidden', status, code: 'FORBIDDEN', message: codecParsed.message || 'You do not have permission for this action.', traceId, raw: err };
    }
    if (status === 409) {
      const rec = (data ?? {}) as Record<string, unknown>;
      return {
        kind: 'conflict',
        status,
        code: 'CONFLICT',
        message: codecParsed.message || 'Version conflict detected.',
        conflict: rec.serverRecord
          ? {
              serverVersion: String(rec.serverVersion ?? ''),
              serverRecord: rec.serverRecord as Record<string, unknown>,
            }
          : undefined,
        traceId,
        raw: err,
      };
    }
    if (status === 429) {
      return {
        kind: 'rate-limit',
        status,
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please wait and retry.',
        retryAfterMs: parseRetryAfterHeader(headers?.['retry-after']),
        traceId,
        raw: err,
      };
    }
    if (status === 400 || status === 422) {
      return {
        kind: 'validation',
        status,
        code: codecParsed.code || 'VALIDATION_ERROR',
        message: codecParsed.message || 'Please fix the highlighted validation errors.',
        fieldErrors: codecParsed.fieldErrors,
        nonFieldErrors: codecParsed.nonFieldErrors,
        traceId,
        raw: err,
      };
    }
    if (status !== undefined && status >= 500) {
      return {
        kind: 'server',
        status,
        code: `HTTP_${status}`,
        message: 'A server error occurred. Please try again or share the Trace ID with support.',
        traceId,
        raw: err,
      };
    }

    return {
      kind: 'unknown',
      status,
      code: codecParsed.code || `HTTP_${status}`,
      message: codecParsed.message || err.message,
      traceId,
      raw: err,
    };
  }

  return {
    kind: 'unknown',
    code: 'UNKNOWN_ERROR',
    message: err instanceof Error ? err.message : 'Unexpected error',
    raw: err,
  };
}

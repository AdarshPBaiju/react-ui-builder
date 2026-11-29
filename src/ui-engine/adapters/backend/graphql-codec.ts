import type { ApiError, BackendProtocolCodec } from '../../core/engines/api-engine/types';

export const graphqlCodec: BackendProtocolCodec = {
  name: 'graphql',
  decodeError(_status, data): Partial<ApiError> {
    const obj = (data ?? {}) as {
      errors?: Array<{ message: string; extensions?: { code?: string; fieldErrors?: Record<string, string[]> } }>;
    };
    const first = obj.errors?.[0];
    return {
      code: first?.extensions?.code ?? 'GRAPHQL_ERROR',
      message: first?.message ?? 'GraphQL request failed.',
      fieldErrors: first?.extensions?.fieldErrors,
      nonFieldErrors: obj.errors?.map((e) => e.message),
    };
  },
};

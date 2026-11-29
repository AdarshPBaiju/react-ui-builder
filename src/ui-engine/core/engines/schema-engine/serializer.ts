import type { FormSchema } from '../../schemas/form.schema';

export interface SerializationDiagnostic {
  path: string;
  reason: string;
}

/**
 * Serializes a FormSchema cleanly while flagging non-serializable TS callbacks
 * (e.g. visibleWhen functions, custom validators, async loaders) so Visual Studio
 * exports never silently drop behavior without notifying the user.
 */
export function serializeSchemaWithDiagnostics(schema: FormSchema): {
  json: string;
  diagnostics: SerializationDiagnostic[];
} {
  const diagnostics: SerializationDiagnostic[] = [];

  const replacer = (key: string, value: unknown): unknown => {
    if (typeof value === 'function') {
      diagnostics.push({
        path: key || 'fn',
        reason: `Function callback "${key}" cannot be serialized to pure JSON and was replaced with a marker.`,
      });
      return `[TS_CALLBACK:${key}]`;
    }
    if (key === 'zodSchema' || key === 'zod') {
      diagnostics.push({
        path: key,
        reason: `Zod schema "${key}" is TypeScript-only and omitted from JSON export.`,
      });
      return `[ZOD_SCHEMA:${key}]`;
    }
    return value;
  };

  return {
    json: JSON.stringify(schema, replacer, 2),
    diagnostics,
  };
}

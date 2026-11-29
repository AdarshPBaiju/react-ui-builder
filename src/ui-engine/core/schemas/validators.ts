import { z } from 'zod';

const fieldNodeMetaSchema: z.ZodTypeAny = z.object({
  kind: z.literal('field'),
  name: z.string().min(1, 'Field name is required'),
  type: z.string().min(1, 'Field type is required'),
  label: z.string(),
  colSpan: z.number().int().min(1).max(12).optional(),
  rowSpan: z.number().int().min(1).max(12).optional(),
}).passthrough();

const layoutNodeMetaSchema: z.ZodTypeAny = z.lazy(() =>
  z.discriminatedUnion('kind', [
    fieldNodeMetaSchema as z.ZodObject<any>,
    z.object({
      kind: z.literal('grid'),
      columns: z.number().int().min(1).max(12).optional(),
      children: z.array(layoutNodeMetaSchema),
    }).passthrough(),
    z.object({
      kind: z.literal('flex'),
      children: z.array(layoutNodeMetaSchema),
    }).passthrough(),
    z.object({
      kind: z.literal('section'),
      title: z.string(),
      children: z.array(layoutNodeMetaSchema),
    }).passthrough(),
    z.object({
      kind: z.literal('tabs'),
      tabs: z.array(z.object({ id: z.string().min(1), label: z.string(), children: z.array(layoutNodeMetaSchema) })),
    }).passthrough(),
    z.object({
      kind: z.literal('accordion'),
      panels: z.array(z.object({ id: z.string().min(1), title: z.string(), children: z.array(layoutNodeMetaSchema) })),
    }).passthrough(),
    z.object({
      kind: z.literal('wizard'),
      steps: z.array(z.object({ id: z.string().min(1), title: z.string(), children: z.array(layoutNodeMetaSchema) })),
    }).passthrough(),
    z.object({
      kind: z.literal('split'),
      primary: z.array(layoutNodeMetaSchema),
      secondary: z.array(layoutNodeMetaSchema),
    }).passthrough(),
    z.object({
      kind: z.literal('repeater'),
      name: z.string().min(1),
      label: z.string(),
      fields: z.array(fieldNodeMetaSchema),
    }).passthrough(),
    z.object({
      kind: z.literal('matrix'),
      name: z.string().min(1),
      label: z.string(),
    }).passthrough(),
    z.object({
      kind: z.literal('callout'),
      tone: z.enum(['info', 'success', 'warning', 'danger']),
      message: z.string(),
    }).passthrough(),
    z.object({ kind: z.literal('divider') }).passthrough(),
    z.object({ kind: z.literal('slot'), id: z.string().min(1), slotName: z.string().min(1) }).passthrough(),
  ])
);

export const formSchemaMetaValidator = z.object({
  id: z.string().min(1, 'Form id is required'),
  layout: z.array(layoutNodeMetaSchema),
}).passthrough();

export const pageSchemaMetaValidator = z.object({
  id: z.string().min(1, 'Page id is required'),
  title: z.string().min(1, 'Page title is required'),
  blocks: z.array(z.object({ kind: z.string().min(1), id: z.string().min(1) }).passthrough()),
}).passthrough();

export interface SchemaValidationIssue {
  path: string;
  message: string;
}

export function validateFormSchemaJSON(raw: unknown): { valid: boolean; issues: SchemaValidationIssue[] } {
  const res = formSchemaMetaValidator.safeParse(raw);
  if (res.success) return { valid: true, issues: [] };
  return {
    valid: false,
    issues: res.error.issues.map((issue) => ({
      path: issue.path.join('.') || 'root',
      message: issue.message,
    })),
  };
}

export function validatePageSchemaJSON(raw: unknown): { valid: boolean; issues: SchemaValidationIssue[] } {
  const res = pageSchemaMetaValidator.safeParse(raw);
  if (res.success) return { valid: true, issues: [] };
  return {
    valid: false,
    issues: res.error.issues.map((issue) => ({
      path: issue.path.join('.') || 'root',
      message: issue.message,
    })),
  };
}
